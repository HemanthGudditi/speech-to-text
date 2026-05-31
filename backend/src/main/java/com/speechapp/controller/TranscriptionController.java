package com.speechapp.controller;

import com.speechapp.dto.DTOs.*;
import com.speechapp.service.TranscriptionService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.Resource;
import org.springframework.core.io.UrlResource;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.List;

@RestController
@RequestMapping("/api/transcriptions")
public class TranscriptionController {

    @Autowired
    private TranscriptionService transcriptionService;

    @Value("${app.upload.dir}")
    private String uploadDir;

    @PostMapping("/upload")
    public ResponseEntity<?> uploadAudio(
            @RequestParam("file") MultipartFile file,
            @RequestParam(value = "language", defaultValue = "en") String language,
            Authentication auth) {
        try {
            TranscriptionResponse response = transcriptionService.uploadAndTranscribe(file, language, auth.getName());
            return ResponseEntity.ok(new ApiResponse(true, "File uploaded, transcription in progress", response));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(new ApiResponse(false, e.getMessage()));
        } catch (IOException e) {
            return ResponseEntity.internalServerError().body(new ApiResponse(false, "File upload failed: " + e.getMessage()));
        }
    }

    @GetMapping
    public ResponseEntity<List<TranscriptionResponse>> getAll(Authentication auth) {
        return ResponseEntity.ok(transcriptionService.getUserTranscriptions(auth.getName()));
    }

    @GetMapping("/{id}")
    public ResponseEntity<?> getOne(@PathVariable Long id, Authentication auth) {
        try {
            return ResponseEntity.ok(transcriptionService.getTranscription(id, auth.getName()));
        } catch (RuntimeException e) {
            return ResponseEntity.notFound().build();
        }
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<?> delete(@PathVariable Long id, Authentication auth) {
        try {
            transcriptionService.deleteTranscription(id, auth.getName());
            return ResponseEntity.ok(new ApiResponse(true, "Transcription deleted"));
        } catch (RuntimeException e) {
            return ResponseEntity.notFound().build();
        }
    }

    @GetMapping("/{id}/download")
    public ResponseEntity<?> downloadTranscript(@PathVariable Long id, Authentication auth) {
        try {
            TranscriptionResponse transcription = transcriptionService.getTranscription(id, auth.getName());
            if (transcription.getTranscriptText() == null) {
                return ResponseEntity.badRequest().body(new ApiResponse(false, "No transcript available"));
            }

            byte[] content = transcription.getTranscriptText().getBytes();
            String filename = "transcript_" + id + ".txt";

            return ResponseEntity.ok()
                    .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + filename + "\"")
                    .contentType(MediaType.TEXT_PLAIN)
                    .body(content);
        } catch (RuntimeException e) {
            return ResponseEntity.notFound().build();
        }
    }
}
