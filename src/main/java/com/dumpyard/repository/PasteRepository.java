package com.dumpyard.repository;

import com.dumpyard.entity.Paste;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.time.LocalDateTime;
import java.util.List;

@Repository
public interface PasteRepository extends JpaRepository<Paste, Long> {

    List<Paste> findByDeletedAtIsNullOrderByIdAsc();

    List<Paste> findByDeletedAtIsNotNullOrderByDeletedAtDesc();

    long deleteByDeletedAtBefore(LocalDateTime cutoff);

    long deleteByDeletedAtIsNotNull();
}
