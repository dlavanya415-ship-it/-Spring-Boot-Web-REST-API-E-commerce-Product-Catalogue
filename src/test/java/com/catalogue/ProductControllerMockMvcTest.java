package com.catalogue;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.annotation.DirtiesContext;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.greaterThanOrEqualTo;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.is;
import static org.hamcrest.Matchers.not;
import static org.hamcrest.Matchers.notNullValue;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.options;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@DirtiesContext(classMode = DirtiesContext.ClassMode.AFTER_CLASS)
class ProductControllerMockMvcTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Test
    void listProductsReturnsSeededTenThousandCatalogueWithTimingAndSecurityHeaders() throws Exception {
        MvcResult result = mockMvc.perform(get("/api/v1/products")
                        .param("page", "0")
                        .param("size", "20"))
                .andExpect(status().isOk())
                .andExpect(header().exists("X-Execution-Time-Ns"))
                .andExpect(header().exists("X-Execution-Time-Ms"))
                .andExpect(header().string("X-Content-Type-Options", "nosniff"))
                .andExpect(header().string("X-Frame-Options", "DENY"))
                .andExpect(jsonPath("$.items", hasSize(20)))
                .andExpect(jsonPath("$.totalItems", greaterThanOrEqualTo(10000)))
                .andExpect(jsonPath("$.page", is(0)))
                .andExpect(jsonPath("$.size", is(20)))
                .andReturn();

        long execNanos = Long.parseLong(result.getResponse().getHeader("X-Execution-Time-Ns"));
        assertTrue(execNanos > 0, "Execution timing header should be positive");
    }

    @Test
    void listProductsFiltersByCategoryMaxPriceAndSortsDescending() throws Exception {
        MvcResult result = mockMvc.perform(get("/api/v1/products")
                        .param("category", "electronics")
                        .param("maxPriceCents", "50000")
                        .param("sortBy", "priceCents")
                        .param("sortDir", "desc")
                        .param("page", "0")
                        .param("size", "15"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items", hasSize(15)))
                .andExpect(jsonPath("$.sortBy", is("priceCents")))
                .andExpect(jsonPath("$.sortDir", is("desc")))
                .andReturn();

        JsonNode root = objectMapper.readTree(result.getResponse().getContentAsString());
        long previousPrice = Long.MAX_VALUE;
        for (JsonNode item : root.get("items")) {
            assertEquals("electronics", item.get("category").asText());
            long price = item.get("priceCents").asLong();
            assertTrue(price <= 50000L);
            assertTrue(price <= previousPrice, "Items must be sorted descending by priceCents");
            previousPrice = price;
        }
    }

    @Test
    void listProductsSearchesByQuery() throws Exception {
        mockMvc.perform(get("/api/v1/products")
                        .param("query", "Acoustic")
                        .param("size", "10"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalItems", greaterThanOrEqualTo(1)))
                .andExpect(jsonPath("$.items[0].name", containsString("Acoustic")));
    }

    @Test
    void createProductPersistsValidPayloadAndRejectsDuplicateSku() throws Exception {
        String payload = """
                {
                  "sku": "CAT-TEST-90001",
                  "name": "NordicCraft Precision Studio Monitor",
                  "category": "electronics",
                  "brand": "NordicCraft",
                  "description": "Calibrated reference monitor built for acoustic mastering suites.",
                  "priceCents": 49900,
                  "stockQuantity": 18,
                  "rating": 4.9
                }
                """;

        MvcResult createResult = mockMvc.perform(post("/api/v1/products")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isCreated())
                .andExpect(header().exists("Location"))
                .andExpect(header().exists("X-Execution-Time-Ns"))
                .andExpect(jsonPath("$.id", notNullValue()))
                .andExpect(jsonPath("$.sku", is("CAT-TEST-90001")))
                .andReturn();

        JsonNode created = objectMapper.readTree(createResult.getResponse().getContentAsString());
        long createdId = created.get("id").asLong();

        mockMvc.perform(get("/api/v1/products/{id}", createdId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.sku", is("CAT-TEST-90001")));

        mockMvc.perform(post("/api/v1/products")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.status", is(409)))
                .andExpect(jsonPath("$.fieldErrors[0].field", is("sku")));
    }

    @Test
    void getMissingProductReturnsStructured404WithoutStackTrace() throws Exception {
        MvcResult result = mockMvc.perform(get("/api/v1/products/9999999"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.status", is(404)))
                .andExpect(jsonPath("$.error", is("Not Found")))
                .andExpect(jsonPath("$.path", is("/api/v1/products/9999999")))
                .andReturn();

        String body = result.getResponse().getContentAsString();
        assertFalse(body.contains("ProductNotFoundException"));
        assertFalse(body.contains("at com.catalogue"));
    }

    @Test
    void rejectsCrLfControlCharsAndAngleBracketsInQueryParameters() throws Exception {
        mockMvc.perform(get("/api/v1/products").param("query", "lamp\r\nX-Injected: true"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status", is(400)));

        mockMvc.perform(get("/api/v1/products").param("query", "lamp<script>alert(1)</script>"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status", is(400)));

        mockMvc.perform(get("/api/v1/products").param("category", "audio\u0007"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status", is(400)));
    }

    @Test
    void rejectsCrLfAndHtmlAngleBracketsInPostBody() throws Exception {
        String angleBracketPayload = """
                {
                  "sku": "CAT-XSS-101",
                  "name": "Lamp <b>Bold</b>",
                  "category": "lighting",
                  "brand": "Solis",
                  "description": "Minimalist desk lamp with anodized aluminum shade.",
                  "priceCents": 8900,
                  "stockQuantity": 12
                }
                """;

        mockMvc.perform(post("/api/v1/products")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(angleBracketPayload))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status", is(400)))
                .andExpect(jsonPath("$.fieldErrors[0].field", is("name")));

        String crlfPayload = """
                {
                  "sku": "CAT-CRLF-102",
                  "name": "Valid Lamp Name",
                  "category": "lighting",
                  "brand": "Solis\\r\\nEvilHeader: 1",
                  "description": "Minimalist desk lamp with anodized aluminum shade.",
                  "priceCents": 8900,
                  "stockQuantity": 12
                }
                """;

        mockMvc.perform(post("/api/v1/products")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(crlfPayload))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status", is(400)))
                .andExpect(jsonPath("$.fieldErrors[0].field", is("brand")));
    }

    @Test
    void rejectsOutOfRangeParametersAndUnknownSortFields() throws Exception {
        mockMvc.perform(get("/api/v1/products").param("page", "-1"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status", is(400)));

        mockMvc.perform(get("/api/v1/products").param("size", "101"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status", is(400)));

        mockMvc.perform(get("/api/v1/products").param("maxPriceCents", "-50"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status", is(400)));

        mockMvc.perform(get("/api/v1/products").param("sortBy", "dropTable"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status", is(400)));

        String oversizedQuery = "a".repeat(101);
        mockMvc.perform(get("/api/v1/products").param("query", oversizedQuery))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status", is(400)));
    }

    @Test
    void rejectsMalformedJsonAndUnknownPropertiesWithoutInternalDetails() throws Exception {
        MvcResult result = mockMvc.perform(post("/api/v1/products")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"sku\":\"CAT-1\",\"unknownField\":true"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status", is(400)))
                .andExpect(jsonPath("$.message", not(containsString("Jackson"))))
                .andReturn();

        assertFalse(result.getResponse().getContentAsString().contains("HttpMessageNotReadableException"));
    }

    @Test
    void corsAllowsConfiguredOriginWithoutWildcardAndRejectsUnknownOrigin() throws Exception {
        mockMvc.perform(options("/api/v1/products")
                        .header("Origin", "http://localhost:3000")
                        .header("Access-Control-Request-Method", "GET")
                        .header("Access-Control-Request-Headers", "Content-Type"))
                .andExpect(status().isOk())
                .andExpect(header().string("Access-Control-Allow-Origin", "http://localhost:3000"))
                .andExpect(header().string("Access-Control-Allow-Origin", not("*")))
                .andExpect(header().string("Access-Control-Allow-Methods", containsString("GET")));

        mockMvc.perform(get("/api/v1/products")
                        .header("Origin", "https://untrusted.example.com"))
                .andExpect(status().isForbidden())
                .andExpect(header().doesNotExist("Access-Control-Allow-Origin"));
    }
}
