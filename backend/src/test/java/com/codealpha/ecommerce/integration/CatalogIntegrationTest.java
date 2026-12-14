package com.codealpha.ecommerce.integration;

import static org.hamcrest.Matchers.greaterThanOrEqualTo;
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.codealpha.ecommerce.entity.Category;
import com.codealpha.ecommerce.entity.Product;
import com.codealpha.ecommerce.repository.CategoryRepository;
import com.codealpha.ecommerce.repository.ProductRepository;
import java.math.BigDecimal;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class CatalogIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private CategoryRepository categoryRepository;

    @Autowired
    private ProductRepository productRepository;

    @Test
    void listCategories_returnsPublicSeededCategories() throws Exception {
        mockMvc.perform(get("/api/v1/categories"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(4)))
                .andExpect(jsonPath("$[0].name").value("Apparel"));
    }

    @Test
    void listProducts_supportsPaginationFilteringSearchAndSorting() throws Exception {
        // Filter by categorySlug and price sort
        mockMvc.perform(get("/api/v1/products")
                        .param("categorySlug", "electronics")
                        .param("sort", "price_asc"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content", hasSize(2)))
                .andExpect(jsonPath("$.content[0].sku").value("ELC-1001"))
                .andExpect(jsonPath("$.content[1].sku").value("ELC-1002"))
                .andExpect(jsonPath("$.totalElements").value(2));

        // Keyword search
        mockMvc.perform(get("/api/v1/products")
                        .param("q", "keyboard"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content", hasSize(1)))
                .andExpect(jsonPath("$.content[0].name").value("Mechanical Keyboard Pro"));

        // Price range & pagination
        mockMvc.perform(get("/api/v1/products")
                        .param("minPrice", "700")
                        .param("maxPrice", "1500")
                        .param("inStockOnly", "true")
                        .param("page", "0")
                        .param("size", "2"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content", hasSize(2)))
                .andExpect(jsonPath("$.totalElements", greaterThanOrEqualTo(2)));
    }

    @Test
    void listProducts_validatesInvalidQueryParams() throws Exception {
        mockMvc.perform(get("/api/v1/products")
                        .param("minPrice", "2000")
                        .param("maxPrice", "1000"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("minPrice cannot be greater than maxPrice"));

        mockMvc.perform(get("/api/v1/products")
                        .param("sort", "unknown_sort"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void getProductDetails_returnsProductAndHidesMissingOrInactive() throws Exception {
        Product activeProduct = productRepository.findAll().stream()
                .filter(Product::isActive)
                .findFirst()
                .orElseThrow();

        mockMvc.perform(get("/api/v1/products/" + activeProduct.getId()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(activeProduct.getId()))
                .andExpect(jsonPath("$.sku").value(activeProduct.getSku()))
                .andExpect(jsonPath("$.inStock").value(true));

        // Inactive product must return 404 publicly
        Category category = categoryRepository.findBySlug("books").orElseThrow();
        Product inactive = new Product();
        inactive.setCategory(category);
        inactive.setName("Hidden Draft Book");
        inactive.setSlug("hidden-draft-book");
        inactive.setSku("BOK-9999");
        inactive.setDescription("Not published yet");
        inactive.setPrice(new BigDecimal("499.00"));
        inactive.setStockQuantity(5);
        inactive.setActive(false);
        inactive.setDeleted(false);
        Product savedInactive = productRepository.saveAndFlush(inactive);

        mockMvc.perform(get("/api/v1/products/" + savedInactive.getId()))
                .andExpect(status().isNotFound());

        mockMvc.perform(get("/api/v1/products/999999"))
                .andExpect(status().isNotFound());
    }
}
