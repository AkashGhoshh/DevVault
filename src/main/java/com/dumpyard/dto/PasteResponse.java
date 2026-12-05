package com.dumpyard.dto;

import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneId;

/** Timestamps are serialized as UTC instants (e.g. 2026-12-05T16:27:39Z) so clients in any timezone agree. */
public record PasteResponse(
        Long id,
        String title,
        String content,
        String tags,
        Boolean isPinned,
        String folder,
        Instant createdAt,
        Instant updatedAt,
        Instant deletedAt,
        Long version
) {
    public static Instant toInstant(LocalDateTime t) {
        return t == null ? null : t.atZone(ZoneId.systemDefault()).toInstant();
    }

    public PasteResponse(Long id, String title, String content, LocalDateTime createdAt, LocalDateTime updatedAt) {
        this(id, title, content, "", false, "General", toInstant(createdAt), toInstant(updatedAt), null, 0L);
    }

    public PasteResponse(Long id, String title, String content, String tags, Boolean isPinned, LocalDateTime createdAt, LocalDateTime updatedAt) {
        this(id, title, content, tags, isPinned, "General", toInstant(createdAt), toInstant(updatedAt), null, 0L);
    }

    public PasteResponse(Long id, String title, String content, String tags, Boolean isPinned, String folder, LocalDateTime createdAt, LocalDateTime updatedAt) {
        this(id, title, content, tags, isPinned, folder, toInstant(createdAt), toInstant(updatedAt), null, 0L);
    }

    public PasteResponse(Long id, String title, String content, String tags, Boolean isPinned, String folder, LocalDateTime createdAt, LocalDateTime updatedAt, LocalDateTime deletedAt) {
        this(id, title, content, tags, isPinned, folder, toInstant(createdAt), toInstant(updatedAt), toInstant(deletedAt), 0L);
    }
}
