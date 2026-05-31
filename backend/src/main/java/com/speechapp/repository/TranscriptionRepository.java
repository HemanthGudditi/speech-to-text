package com.speechapp.repository;

import com.speechapp.entity.Transcription;
import com.speechapp.entity.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;
import java.util.List;
import java.util.Optional;

@Repository
public interface TranscriptionRepository extends JpaRepository<Transcription, Long> {
    List<Transcription> findByUserOrderByCreatedAtDesc(User user);
    Optional<Transcription> findByIdAndUser(Long id, User user);
    Optional<Transcription> findByAssemblyAiId(String assemblyAiId);

    @Query("SELECT COUNT(t) FROM Transcription t WHERE t.user = :user")
    Long countByUser(User user);

    @Query("SELECT t FROM Transcription t WHERE t.user = :user AND t.status = :status ORDER BY t.createdAt DESC")
    List<Transcription> findByUserAndStatus(User user, Transcription.TranscriptionStatus status);
}
