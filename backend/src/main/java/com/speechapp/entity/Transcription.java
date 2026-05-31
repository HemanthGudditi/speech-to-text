package com.speechapp.entity;

import jakarta.persistence.*;
import lombok.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "transcriptions")
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Transcription {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @Column(name = "audio_file_name")
    private String audioFileName;

    @Column(name = "audio_file_path")
    private String audioFilePath;

    @Column(name = "original_file_name")
    private String originalFileName;

    @Column(name = "file_size")
    private Long fileSize;

    @Column(name = "duration_seconds")
    private Double durationSeconds;

    @Column(columnDefinition = "TEXT")
    private String transcriptText;

    @Column(length = 10)
    private String language;

    @Enumerated(EnumType.STRING)
    private TranscriptionStatus status;

    @Column(name = "assembly_ai_id")
    private String assemblyAiId;

    @Column(name = "confidence_score")
    private Double confidenceScore;

    @Column(name = "created_at")
    private LocalDateTime createdAt;

    @Column(name = "completed_at")
    private LocalDateTime completedAt;

    @PrePersist
    protected void onCreate() {
        createdAt = LocalDateTime.now();
    }

    public enum TranscriptionStatus {
        UPLOADING, PROCESSING, COMPLETED, FAILED
    }
}
