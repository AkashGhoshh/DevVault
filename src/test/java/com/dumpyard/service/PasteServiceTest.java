package com.dumpyard.service;

import com.dumpyard.dto.CreatePasteRequest;
import com.dumpyard.dto.PasteResponse;
import com.dumpyard.dto.UpdatePasteRequest;
import com.dumpyard.entity.Paste;
import com.dumpyard.exception.PasteNotFoundException;
import com.dumpyard.repository.PasteRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class PasteServiceTest {

    @Mock
    private PasteRepository pasteRepository;

    private PasteServiceImpl pasteService;

    private Paste paste;

    @BeforeEach
    void setUp() {
        pasteService = new PasteServiceImpl(pasteRepository, 30);
        paste = new Paste();
        paste.setId(1L);
        paste.setTitle("Sample Note");
        paste.setContent("Hello World");
        paste.setTags("architecture,api");
        paste.setIsPinned(true);
        paste.setFolder("Architecture");
        paste.setCreatedAt(LocalDateTime.now());
        paste.setUpdatedAt(LocalDateTime.now());
    }

    @Test
    void testCreatePaste_Success() {
        when(pasteRepository.save(any(Paste.class))).thenReturn(paste);

        PasteResponse response = pasteService.createPaste(new CreatePasteRequest("Sample Note", "Hello World"));

        assertNotNull(response);
        assertEquals(1L, response.id());
        assertEquals("Sample Note", response.title());
        assertEquals("Hello World", response.content());
        verify(pasteRepository, times(1)).save(any(Paste.class));
    }

    @Test
    void testGetPaste_Found() {
        when(pasteRepository.findById(1L)).thenReturn(Optional.of(paste));

        PasteResponse response = pasteService.getPaste(1L);

        assertNotNull(response);
        assertEquals(1L, response.id());
        assertEquals("Sample Note", response.title());
    }

    @Test
    void testGetPaste_NotFound() {
        when(pasteRepository.findById(999L)).thenReturn(Optional.empty());

        assertThrows(PasteNotFoundException.class, () -> pasteService.getPaste(999L));
    }

    @Test
    void testGetAllPastes() {
        when(pasteRepository.findByDeletedAtIsNullOrderByIdAsc()).thenReturn(List.of(paste));

        List<PasteResponse> all = pasteService.getAllPastes();

        assertEquals(1, all.size());
        assertEquals("Sample Note", all.get(0).title());
    }

    @Test
    void testUpdatePaste_Success() {
        when(pasteRepository.findById(1L)).thenReturn(Optional.of(paste));
        when(pasteRepository.saveAndFlush(any(Paste.class))).thenReturn(paste);

        PasteResponse response = pasteService.updatePaste(1L, new UpdatePasteRequest("Updated Title", "New Content"));

        assertNotNull(response);
        verify(pasteRepository, times(1)).saveAndFlush(paste);
    }

    @Test
    void testDeletePaste_MovesToTrash() {
        when(pasteRepository.findById(1L)).thenReturn(Optional.of(paste));

        pasteService.deletePaste(1L);

        assertNotNull(paste.getDeletedAt());
        verify(pasteRepository).save(paste);
        verify(pasteRepository, never()).deleteById(any());
    }

    @Test
    void testDeletePaste_NotFound() {
        when(pasteRepository.findById(999L)).thenReturn(Optional.empty());

        assertThrows(PasteNotFoundException.class, () -> pasteService.deletePaste(999L));
    }

    @Test
    void testDeletePaste_AlreadyTrashedIsNotFound() {
        paste.setDeletedAt(LocalDateTime.now());
        when(pasteRepository.findById(1L)).thenReturn(Optional.of(paste));

        assertThrows(PasteNotFoundException.class, () -> pasteService.deletePaste(1L));
    }

    @Test
    void testTrashedPasteIsHiddenFromGetAndUpdate() {
        paste.setDeletedAt(LocalDateTime.now());
        when(pasteRepository.findById(1L)).thenReturn(Optional.of(paste));

        assertThrows(PasteNotFoundException.class, () -> pasteService.getPaste(1L));
        assertThrows(PasteNotFoundException.class,
                () -> pasteService.updatePaste(1L, new UpdatePasteRequest("T", "C")));
    }

    @Test
    void testRestorePaste_ClearsDeletedAt() {
        paste.setDeletedAt(LocalDateTime.now());
        when(pasteRepository.findById(1L)).thenReturn(Optional.of(paste));
        when(pasteRepository.save(any(Paste.class))).thenReturn(paste);

        PasteResponse restored = pasteService.restorePaste(1L);

        assertNull(restored.deletedAt());
        assertNull(paste.getDeletedAt());
    }

    @Test
    void testRestorePaste_LiveNoteIsNotFound() {
        when(pasteRepository.findById(1L)).thenReturn(Optional.of(paste));

        assertThrows(PasteNotFoundException.class, () -> pasteService.restorePaste(1L));
    }

    @Test
    void testDeletePastePermanently_OnlyWorksOnTrashedNotes() {
        when(pasteRepository.findById(1L)).thenReturn(Optional.of(paste));
        assertThrows(PasteNotFoundException.class, () -> pasteService.deletePastePermanently(1L));
        verify(pasteRepository, never()).delete(any());

        paste.setDeletedAt(LocalDateTime.now());
        pasteService.deletePastePermanently(1L);
        verify(pasteRepository).delete(paste);
    }

    @Test
    void testGetTrash_ReturnsTrashedNotesWithTimestamp() {
        paste.setDeletedAt(LocalDateTime.now());
        when(pasteRepository.findByDeletedAtIsNotNullOrderByDeletedAtDesc()).thenReturn(List.of(paste));

        List<PasteResponse> trash = pasteService.getTrash();

        assertEquals(1, trash.size());
        assertNotNull(trash.get(0).deletedAt());
    }

    @Test
    void testPurgeExpiredTrash_UsesRetentionCutoff() {
        when(pasteRepository.deleteByDeletedAtBefore(any(LocalDateTime.class))).thenReturn(2L);
        LocalDateTime before = LocalDateTime.now().minusDays(30).minusSeconds(1);

        long removed = pasteService.purgeExpiredTrash();

        assertEquals(2L, removed);
        verify(pasteRepository).deleteByDeletedAtBefore(argThat(c -> c.isAfter(before) && c.isBefore(LocalDateTime.now().minusDays(29))));
    }

    @Test
    void testCreatePaste_WithTagsAndPin() {
        when(pasteRepository.save(any(Paste.class))).thenReturn(paste);

        PasteResponse response = pasteService.createPaste(new CreatePasteRequest("Sample Note", "Hello World", "architecture,api", true, "Architecture"));

        assertNotNull(response);
        assertEquals("architecture,api", response.tags());
        assertTrue(response.isPinned());
        assertEquals("Architecture", response.folder());
    }

    @Test
    void testUpdatePaste_WithTagsAndPin() {
        when(pasteRepository.findById(1L)).thenReturn(Optional.of(paste));
        when(pasteRepository.saveAndFlush(any(Paste.class))).thenReturn(paste);

        PasteResponse response = pasteService.updatePaste(1L, new UpdatePasteRequest("Updated Title", "New Content", "backend", false, "Backend"));

        assertNotNull(response);
        verify(pasteRepository, times(1)).saveAndFlush(paste);
    }

    @Test
    void createStripsNulCharacters() {
        when(pasteRepository.save(org.mockito.ArgumentMatchers.any(com.dumpyard.entity.Paste.class)))
                .thenAnswer(inv -> inv.getArgument(0));
        var res = pasteService.createPaste(new com.dumpyard.dto.CreatePasteRequest("a\u0000b", "x\u0000y"));
        org.junit.jupiter.api.Assertions.assertEquals("ab", res.title());
        org.junit.jupiter.api.Assertions.assertEquals("xy", res.content());
    }

    @Test
    void updateWithStaleVersionIsRejected() {
        com.dumpyard.entity.Paste p = new com.dumpyard.entity.Paste();
        p.setId(7L); p.setTitle("t"); p.setContent("c"); p.setVersion(3L);
        when(pasteRepository.findById(7L)).thenReturn(java.util.Optional.of(p));
        org.junit.jupiter.api.Assertions.assertThrows(com.dumpyard.exception.PasteConflictException.class,
                () -> pasteService.updatePaste(7L, new UpdatePasteRequest("t", "new", "", false, "General", 2L)));
    }

    @Test
    void updateWithCurrentVersionSucceeds() {
        com.dumpyard.entity.Paste p = new com.dumpyard.entity.Paste();
        p.setId(7L); p.setTitle("t"); p.setContent("c"); p.setVersion(3L);
        when(pasteRepository.findById(7L)).thenReturn(java.util.Optional.of(p));
        when(pasteRepository.saveAndFlush(org.mockito.ArgumentMatchers.any(com.dumpyard.entity.Paste.class)))
                .thenAnswer(inv -> inv.getArgument(0));
        var res = pasteService.updatePaste(7L, new UpdatePasteRequest("t", "new", "", false, "General", 3L));
        org.junit.jupiter.api.Assertions.assertEquals("new", res.content());
    }
}
