package com.dumpyard.controller;

import com.dumpyard.dto.CreatePasteRequest;
import com.dumpyard.dto.PasteResponse;
import com.dumpyard.dto.UpdatePasteRequest;
import com.dumpyard.exception.GlobalExceptionHandler;
import com.dumpyard.exception.PasteNotFoundException;
import com.dumpyard.service.PasteService;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

import java.time.LocalDateTime;
import java.util.List;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doNothing;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@WebMvcTest(PasteController.class)
@Import(GlobalExceptionHandler.class)
class PasteControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @MockBean
    private PasteService pasteService;

    @Test
    void testCreatePaste_Success() throws Exception {
        PasteResponse response = new PasteResponse(1L, "Title", "Content", LocalDateTime.now(), LocalDateTime.now());
        when(pasteService.createPaste(any(CreatePasteRequest.class))).thenReturn(response);

        mockMvc.perform(post("/api/pastes")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(new CreatePasteRequest("Title", "Content"))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").value(1))
                .andExpect(jsonPath("$.title").value("Title"));
    }

    @Test
    void testGetPaste_Found() throws Exception {
        PasteResponse response = new PasteResponse(1L, "Title", "Content", LocalDateTime.now(), LocalDateTime.now());
        when(pasteService.getPaste(1L)).thenReturn(response);

        mockMvc.perform(get("/api/pastes/1"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(1))
                .andExpect(jsonPath("$.content").value("Content"));
    }

    @Test
    void testGetPaste_NotFound() throws Exception {
        when(pasteService.getPaste(999L)).thenThrow(new PasteNotFoundException("Paste not found with id: 999"));

        mockMvc.perform(get("/api/pastes/999"))
                .andExpect(status().isNotFound());
    }

    @Test
    void testGetAllPastes() throws Exception {
        PasteResponse response = new PasteResponse(1L, "Title", "Content", LocalDateTime.now(), LocalDateTime.now());
        when(pasteService.getAllPastes()).thenReturn(List.of(response));

        mockMvc.perform(get("/api/pastes"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1));
    }

    @Test
    void testUpdatePaste() throws Exception {
        PasteResponse response = new PasteResponse(1L, "New Title", "New Content", LocalDateTime.now(), LocalDateTime.now());
        when(pasteService.updatePaste(eq(1L), any(UpdatePasteRequest.class))).thenReturn(response);

        mockMvc.perform(put("/api/pastes/1")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(new UpdatePasteRequest("New Title", "New Content"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.title").value("New Title"));
    }

    @Test
    void testDeletePaste() throws Exception {
        doNothing().when(pasteService).deletePaste(1L);

        mockMvc.perform(delete("/api/pastes/1"))
                .andExpect(status().isNoContent());
    }

    @Test
    void testGetTrash() throws Exception {
        PasteResponse trashed = new PasteResponse(7L, "Gone", "x", "", false, "General",
                LocalDateTime.now(), LocalDateTime.now(), LocalDateTime.now());
        when(pasteService.getTrash()).thenReturn(java.util.List.of(trashed));

        mockMvc.perform(get("/api/pastes/trash"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].id").value(7))
                .andExpect(jsonPath("$[0].deletedAt").exists());
    }

    @Test
    void testRestorePaste() throws Exception {
        when(pasteService.restorePaste(7L)).thenReturn(
                new PasteResponse(7L, "Back", "x", LocalDateTime.now(), LocalDateTime.now()));

        mockMvc.perform(post("/api/pastes/7/restore"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.title").value("Back"));
    }

    @Test
    void testRestorePaste_NotInTrash_Returns404() throws Exception {
        when(pasteService.restorePaste(8L)).thenThrow(new PasteNotFoundException("nope"));

        mockMvc.perform(post("/api/pastes/8/restore"))
                .andExpect(status().isNotFound());
    }

    @Test
    void testDeletePermanently_And_EmptyTrash() throws Exception {
        mockMvc.perform(delete("/api/pastes/7/permanent")).andExpect(status().isNoContent());
        mockMvc.perform(delete("/api/pastes/trash")).andExpect(status().isNoContent());
        verify(pasteService).deletePastePermanently(7L);
        verify(pasteService).emptyTrash();
    }

    @Test
    void testMalformedJson_Returns400() throws Exception {
        mockMvc.perform(post("/api/pastes")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{not-json"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400));
    }

    @Test
    void testNonNumericId_Returns400() throws Exception {
        mockMvc.perform(get("/api/pastes/abc"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400));
    }

    @Test
    void testUnsupportedMethod_Returns405() throws Exception {
        mockMvc.perform(patch("/api/pastes/1"))
                .andExpect(status().isMethodNotAllowed());
    }

    @Test
    void testUnsupportedMediaType_Returns415() throws Exception {
        mockMvc.perform(post("/api/pastes")
                .contentType(MediaType.TEXT_PLAIN)
                .content("hello"))
                .andExpect(status().isUnsupportedMediaType());
    }

    @Test
    void testOversizedTitle_Returns400() throws Exception {
        String longTitle = "t".repeat(300);
        mockMvc.perform(post("/api/pastes")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(new CreatePasteRequest(longTitle, "Content"))))
                .andExpect(status().isBadRequest());
    }

    @Test
    void testOversizedFolderOnUpdate_Returns400() throws Exception {
        UpdatePasteRequest req = new UpdatePasteRequest("T", "C", "", false, "f".repeat(300));
        mockMvc.perform(put("/api/pastes/1")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isBadRequest());
    }
}
