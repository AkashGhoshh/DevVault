package com.dumpyard.exception;

public class PasteConflictException extends RuntimeException {
    public PasteConflictException(String message) {
        super(message);
    }
}
