package com.dumpyard.dto;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record CreatePasteRequest(
        @Size(max = 255, message = "Title must be at most 255 characters") String title,
        @NotNull(message = "Content cannot be null")
        @Size(max = 5_000_000, message = "Content is too large") String content,
        @Size(max = 255, message = "Tags must be at most 255 characters") String tags,
        Boolean isPinned,
        @Size(max = 255, message = "Folder must be at most 255 characters") String folder
) {
    public CreatePasteRequest(String content) {
        this("", content, "", false, "General");
    }

    public CreatePasteRequest(String title, String content) {
        this(title, content, "", false, "General");
    }

    public CreatePasteRequest(String title, String content, String tags, Boolean isPinned) {
        this(title, content, tags, isPinned, "General");
    }
}
