package com.dumpyard.config;

import com.dumpyard.controller.HealthController;
import org.junit.jupiter.api.Test;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

class SecurityHardeningTest {

    private final MockMvc mvc = MockMvcBuilders.standaloneSetup(new HealthController())
            .addFilters(new SecurityHeadersFilter()).build();

    @Test
    void responsesCarryHardeningHeaders() throws Exception {
        mvc.perform(get("/api/health"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("UP"))
                .andExpect(header().string("X-Content-Type-Options", "nosniff"))
                .andExpect(header().string("X-Frame-Options", "DENY"))
                .andExpect(header().string("Referrer-Policy", "strict-origin-when-cross-origin"))
                .andExpect(header().string("Content-Security-Policy",
                        org.hamcrest.Matchers.containsString("frame-ancestors 'none'")));
    }

    @Test
    void hstsOnlyOverHttps() throws Exception {
        mvc.perform(get("/api/health")).andExpect(header().doesNotExist("Strict-Transport-Security"));
        mvc.perform(get("https://localhost/api/health")).andExpect(header().exists("Strict-Transport-Security"));
    }

    @Test
    void prodGuardRejectsMissingOrUnresolvedPassword() {
        assertThrows(IllegalStateException.class, () -> new ProdConfigGuard("", "t").check());
        assertThrows(IllegalStateException.class, () -> new ProdConfigGuard("${SPRING_DATASOURCE_PASSWORD}", "t").check());
        assertThrows(IllegalStateException.class, () -> new ProdConfigGuard("s3cret", "").check());
        new ProdConfigGuard("s3cret", "tok").check();
    }

    @Test
    void tokenFilterProtectsApiButNotHealthOrStatic() throws Exception {
        MockMvc secured = MockMvcBuilders.standaloneSetup(new HealthController(), new TokenProbe())
                .addFilters(new ApiTokenFilter("s3cret")).build();
        secured.perform(get("/api/probe")).andExpect(status().isUnauthorized());
        secured.perform(get("/api/probe").header("Authorization", "Bearer wrong")).andExpect(status().isUnauthorized());
        secured.perform(get("/api/probe").header("Authorization", "Bearer s3cret")).andExpect(status().isOk());
        secured.perform(get("/api/health")).andExpect(status().isOk());
        MockMvc open = MockMvcBuilders.standaloneSetup(new TokenProbe()).addFilters(new ApiTokenFilter("")).build();
        open.perform(get("/api/probe")).andExpect(status().isOk());
    }

    @Test
    void bodyLimitFilterReturns413() throws Exception {
        var req = new org.springframework.mock.web.MockHttpServletRequest("POST", "/api/probe") {
            @Override public long getContentLengthLong() { return BodyLimitFilter.MAX_BODY_BYTES + 1; }
        };
        var res = new org.springframework.mock.web.MockHttpServletResponse();
        var chain = new org.springframework.mock.web.MockFilterChain();
        new BodyLimitFilter().doFilter(req, res, chain);
        org.junit.jupiter.api.Assertions.assertEquals(413, res.getStatus());
        org.junit.jupiter.api.Assertions.assertNull(chain.getRequest());
    }

    @org.springframework.web.bind.annotation.RestController
    static class TokenProbe {
        @org.springframework.web.bind.annotation.RequestMapping("/api/probe")
        String probe() { return "ok"; }
    }
}
