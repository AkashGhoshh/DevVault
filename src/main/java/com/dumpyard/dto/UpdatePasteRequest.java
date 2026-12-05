package com.dumpyard.dto;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record UpdatePasteRequest(
        @Size(max = 255, message = "Title must be at most 255 characters") String title,
        @NotNull(message = "Content cannot be null")
        @Size(max = 5_000_000, message = "Content is too large") String content,
        @Size(max = 255, message = "Tags must be at most 255 characters") String tags,
        Boolean isPinned,
        @Size(max = 255, message = "Folder must be at most 255 characters") String folder,
        /** Optional: the version the client last saw. A mismatch is rejected with 409 instead of overwriting. */
        Long version
) {
    public UpdatePasteRequest(String title, String content, String tags, Boolean isPinned, String folder) {
        this(title, content, tags, isPinned, folder, null);
    }

    public UpdatePasteRequest(String content) {
        this("", content, "", false, "General", null);
    }

    public UpdatePasteRequest(String title, String content) {
        this(title, content, "", false, "General", null);
    }

    public UpdatePasteRequest(String title, String content, String tags, Boolean isPinned) {
        this(title, content, tags, isPinned, "General", null);
    }
}
