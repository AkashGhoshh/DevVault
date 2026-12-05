package com.dumpyard.service;

import com.dumpyard.dto.CreatePasteRequest;
import com.dumpyard.dto.PasteResponse;
import com.dumpyard.dto.UpdatePasteRequest;
import com.dumpyard.entity.Paste;
import com.dumpyard.exception.PasteConflictException;
import com.dumpyard.exception.PasteNotFoundException;
import com.dumpyard.repository.PasteRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;

@Service
@Transactional(readOnly = true)
public class PasteServiceImpl implements PasteService {

    private static final Logger log = LoggerFactory.getLogger(PasteServiceImpl.class);

    private final PasteRepository pasteRepository;
    private final int trashRetentionDays;

    public PasteServiceImpl(PasteRepository pasteRepository,
                            @Value("${devvault.trash.retention-days:30}") int trashRetentionDays) {
        this.pasteRepository = pasteRepository;
        this.trashRetentionDays = trashRetentionDays;
    }

    /** A trashed note behaves as if it does not exist for normal reads and writes. */
    private Paste findLive(Long id) {
        return pasteRepository.findById(id)
                .filter(p -> p.getDeletedAt() == null)
                .orElseThrow(() -> new PasteNotFoundException("Paste not found with id: " + id));
    }

    private Paste findTrashed(Long id) {
        return pasteRepository.findById(id)
                .filter(p -> p.getDeletedAt() != null)
                .orElseThrow(() -> new PasteNotFoundException("Trashed paste not found with id: " + id));
    }

    @Override
    @Transactional
    public PasteResponse createPaste(CreatePasteRequest request) {
        Paste paste = new Paste();
        paste.setTitle(request.title() != null && !request.title().isBlank() ? clean(request.title()) : "Untitled Note");
        paste.setContent(clean(request.content()));
        paste.setTags(request.tags() != null ? clean(request.tags()) : "");
        paste.setIsPinned(request.isPinned() != null ? request.isPinned() : false);
        paste.setFolder(request.folder() != null && !request.folder().isBlank() ? clean(request.folder()) : "General");
        paste.setCreatedAt(LocalDateTime.now());
        paste.setUpdatedAt(LocalDateTime.now());

        Paste saved = pasteRepository.save(paste);
        return toResponse(saved);
    }

    @Override
    public PasteResponse getPaste(Long id) {
        return toResponse(findLive(id));
    }

    @Override
    public List<PasteResponse> getAllPastes() {
        return pasteRepository.findByDeletedAtIsNullOrderByIdAsc()
                .stream()
                .map(this::toResponse)
                .toList();
    }

    @Override
    @Transactional
    public PasteResponse updatePaste(Long id, UpdatePasteRequest request) {
        Paste paste = findLive(id);
        if (request.version() != null && !request.version().equals(paste.getVersion())) {
            throw new PasteConflictException("Note was modified elsewhere (version " + paste.getVersion() + ")");
        }

        if (request.title() != null && !request.title().isBlank()) {
            paste.setTitle(clean(request.title()));
        }
        paste.setContent(clean(request.content()));
        if (request.tags() != null) {
            paste.setTags(clean(request.tags()));
        }
        if (request.isPinned() != null) {
            paste.setIsPinned(request.isPinned());
        }
        if (request.folder() != null && !request.folder().isBlank()) {
            paste.setFolder(clean(request.folder()));
        }
        paste.setUpdatedAt(LocalDateTime.now());

        Paste updated = pasteRepository.saveAndFlush(paste);
        return toResponse(updated);
    }

    @Override
    @Transactional
    public void deletePaste(Long id) {
        Paste paste = findLive(id);
        paste.setDeletedAt(LocalDateTime.now());
        pasteRepository.save(paste);
    }

    @Override
    public List<PasteResponse> getTrash() {
        return pasteRepository.findByDeletedAtIsNotNullOrderByDeletedAtDesc()
                .stream()
                .map(this::toResponse)
                .toList();
    }

    @Override
    @Transactional
    public PasteResponse restorePaste(Long id) {
        Paste paste = findTrashed(id);
        paste.setDeletedAt(null);
        return toResponse(pasteRepository.save(paste));
    }

    @Override
    @Transactional
    public void deletePastePermanently(Long id) {
        pasteRepository.delete(findTrashed(id));
    }

    @Override
    @Transactional
    public long emptyTrash() {
        return pasteRepository.deleteByDeletedAtIsNotNull();
    }

    @Override
    @Transactional
    @Scheduled(cron = "${devvault.trash.purge-cron:0 15 3 * * *}")
    public long purgeExpiredTrash() {
        long removed = pasteRepository.deleteByDeletedAtBefore(LocalDateTime.now().minusDays(trashRetentionDays));
        if (removed > 0) {
            log.info("Purged {} trashed note(s) older than {} days", removed, trashRetentionDays);
        }
        return removed;
    }

    /** NUL characters are rejected by PostgreSQL text columns (would surface as a 500), so drop them. */
    private static String clean(String value) {
        return value == null ? null : value.replace("\u0000", "");
    }

    private PasteResponse toResponse(Paste paste) {
        return new PasteResponse(
                paste.getId(),
                paste.getTitle(),
                paste.getContent(),
                paste.getTags() != null ? paste.getTags() : "",
                paste.getIsPinned() != null ? paste.getIsPinned() : false,
                paste.getFolder() != null ? paste.getFolder() : "General",
                PasteResponse.toInstant(paste.getCreatedAt()),
                PasteResponse.toInstant(paste.getUpdatedAt()),
                PasteResponse.toInstant(paste.getDeletedAt()),
                paste.getVersion() != null ? paste.getVersion() : 0L
        );
    }
}
