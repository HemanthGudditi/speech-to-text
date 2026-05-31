package com.speechapp.service;

import com.speechapp.dto.DTOs.*;
import com.speechapp.entity.Transcription;
import com.speechapp.entity.User;
import com.speechapp.repository.TranscriptionRepository;
import com.speechapp.repository.UserRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.File;
import java.io.IOException;
import java.nio.file.*;
import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
public class TranscriptionService {

    @Autowired
    private TranscriptionRepository transcriptionRepository;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private AssemblyAIService assemblyAIService;

    @Value("${app.upload.dir}")
    private String uploadDir;

    public TranscriptionResponse uploadAndTranscribe(MultipartFile file, String language, String username) throws IOException {
        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new RuntimeException("User not found"));

        // Validate file type
        String contentType = file.getContentType();
        if (contentType == null || (!contentType.startsWith("audio/") && !contentType.startsWith("video/"))) {
            throw new IllegalArgumentException("Only audio files are allowed");
        }

        // Save file
        String savedFileName = saveFile(file);
        String filePath = uploadDir + "/" + savedFileName;

        // Create transcription record
        Transcription transcription = Transcription.builder()
                .user(user)
                .audioFileName(savedFileName)
                .audioFilePath(filePath)
                .originalFileName(file.getOriginalFilename())
                .fileSize(file.getSize())
                .language(language != null ? language : "en")
                .status(Transcription.TranscriptionStatus.PROCESSING)
                .build();

        transcription = transcriptionRepository.save(transcription);

        // Process async
        processTranscription(transcription.getId(), filePath, language);

        return mapToResponse(transcription);
    }

    @Async
    public void processTranscription(Long transcriptionId, String filePath, String language) {
        try {
            Transcription transcription = transcriptionRepository.findById(transcriptionId)
                    .orElseThrow(() -> new RuntimeException("Transcription not found"));

            File audioFile = new File(filePath);
            if (!audioFile.exists()) {
                throw new IOException("Audio file not found: " + filePath);
            }

            // Upload to AssemblyAI
            String uploadUrl = assemblyAIService.uploadAudio(audioFile);

            // Submit transcription
            String assemblyId = assemblyAIService.submitTranscription(uploadUrl, language);
            transcription.setAssemblyAiId(assemblyId);
            transcriptionRepository.save(transcription);

            // Poll for result
            AssemblyAIService.TranscriptionResult result = assemblyAIService.pollTranscription(assemblyId);

            if ("completed".equals(result.status())) {
                transcription.setTranscriptText(result.text());
                transcription.setConfidenceScore(result.confidence());
                transcription.setStatus(Transcription.TranscriptionStatus.COMPLETED);
                transcription.setCompletedAt(LocalDateTime.now());
            } else {
                transcription.setTranscriptText("Transcription failed: " + result.text());
                transcription.setStatus(Transcription.TranscriptionStatus.FAILED);
            }

            transcriptionRepository.save(transcription);

        } catch (Exception e) {
            transcriptionRepository.findById(transcriptionId).ifPresent(t -> {
                t.setStatus(Transcription.TranscriptionStatus.FAILED);
                t.setTranscriptText("Error: " + e.getMessage());
                transcriptionRepository.save(t);
            });
        }
    }

    private String saveFile(MultipartFile file) throws IOException {
        Path uploadPath = Paths.get(uploadDir);
        if (!Files.exists(uploadPath)) {
            Files.createDirectories(uploadPath);
        }

        String originalFilename = file.getOriginalFilename();
        String extension = originalFilename != null && originalFilename.contains(".")
                ? originalFilename.substring(originalFilename.lastIndexOf("."))
                : ".audio";
        String fileName = UUID.randomUUID() + extension;

        Path filePath = uploadPath.resolve(fileName);
        Files.copy(file.getInputStream(), filePath, StandardCopyOption.REPLACE_EXISTING);
        return fileName;
    }

    public List<TranscriptionResponse> getUserTranscriptions(String username) {
        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new RuntimeException("User not found"));
        return transcriptionRepository.findByUserOrderByCreatedAtDesc(user)
                .stream()
                .map(this::mapToResponse)
                .collect(Collectors.toList());
    }

    public TranscriptionResponse getTranscription(Long id, String username) {
        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new RuntimeException("User not found"));
        Transcription transcription = transcriptionRepository.findByIdAndUser(id, user)
                .orElseThrow(() -> new RuntimeException("Transcription not found"));
        return mapToResponse(transcription);
    }

    public void deleteTranscription(Long id, String username) {
        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new RuntimeException("User not found"));
        Transcription transcription = transcriptionRepository.findByIdAndUser(id, user)
                .orElseThrow(() -> new RuntimeException("Transcription not found"));

        // Delete audio file
        try {
            Files.deleteIfExists(Paths.get(transcription.getAudioFilePath()));
        } catch (IOException e) {
            // log warning but continue
        }

        transcriptionRepository.delete(transcription);
    }

    public UserProfileResponse getUserProfile(String username) {
        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new RuntimeException("User not found"));
        Long count = transcriptionRepository.countByUser(user);

        UserProfileResponse profile = new UserProfileResponse();
        profile.setId(user.getId());
        profile.setUsername(user.getUsername());
        profile.setEmail(user.getEmail());
        profile.setFullName(user.getFullName());
        profile.setTotalTranscriptions(count);
        profile.setCreatedAt(user.getCreatedAt());
        return profile;
    }

    private TranscriptionResponse mapToResponse(Transcription t) {
        TranscriptionResponse response = new TranscriptionResponse();
        response.setId(t.getId());
        response.setAudioFileName(t.getAudioFileName());
        response.setOriginalFileName(t.getOriginalFileName());
        response.setFileSize(t.getFileSize());
        response.setTranscriptText(t.getTranscriptText());
        response.setLanguage(t.getLanguage());
        response.setStatus(t.getStatus());
        response.setConfidenceScore(t.getConfidenceScore());
        response.setCreatedAt(t.getCreatedAt());
        response.setCompletedAt(t.getCompletedAt());
        return response;
    }
}
