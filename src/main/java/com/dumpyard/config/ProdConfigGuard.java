package com.dumpyard.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;

import jakarta.annotation.PostConstruct;

/** Fails fast in the prod profile instead of connecting with a missing or unresolved DB password. */
@Component
@Profile("prod")
public class ProdConfigGuard {

    private final String password;
    private final String authToken;

    public ProdConfigGuard(@Value("${spring.datasource.password:}") String password,
                           @Value("${devvault.auth.token:}") String authToken) {
        this.password = password;
        this.authToken = authToken;
    }

    @PostConstruct
    void check() {
        if (password == null || password.isBlank() || password.startsWith("${")) {
            throw new IllegalStateException("SPRING_DATASOURCE_PASSWORD must be set for the prod profile");
        }
        if (authToken == null || authToken.isBlank() || authToken.startsWith("${")) {
            throw new IllegalStateException("DEVVAULT_AUTH_TOKEN must be set for the prod profile (the API is otherwise open)");
        }
    }
}
