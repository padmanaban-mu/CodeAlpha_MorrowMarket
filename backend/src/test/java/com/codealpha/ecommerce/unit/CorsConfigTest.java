package com.codealpha.ecommerce.unit;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.codealpha.ecommerce.config.AppProperties;
import com.codealpha.ecommerce.config.CorsConfig;
import java.math.BigDecimal;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.mock.env.MockEnvironment;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.web.cors.CorsConfigurationSource;

class CorsConfigTest {

    private final CorsConfig corsConfig = new CorsConfig();

    @Test
    void prodProfile_rejectsMissingDbUrlMissingCorsAndLocalhostCors() {
        MockEnvironment missingDbEnv = new MockEnvironment()
                .withProperty("spring.datasource.url", "")
                .withProperty("app.cors.allowed-origins", "https://shop.morrowmarket.com");
        missingDbEnv.setActiveProfiles("prod");

        assertThatThrownBy(() -> corsConfig.corsConfigurationSource(props("https://shop.morrowmarket.com"), missingDbEnv))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("DB_URL");

        MockEnvironment prodEnv = new MockEnvironment()
                .withProperty("spring.datasource.url", "jdbc:postgresql://db.internal:5432/ecommerce_db");
        prodEnv.setActiveProfiles("prod");

        assertThatThrownBy(() -> corsConfig.corsConfigurationSource(props(), prodEnv))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("APP_CORS_ALLOWED_ORIGINS");

        assertThatThrownBy(() -> corsConfig.corsConfigurationSource(props("http://localhost:5173"), prodEnv))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("localhost");

        assertThatThrownBy(() -> corsConfig.corsConfigurationSource(props("*"), prodEnv))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("Wildcard");
    }

    @Test
    void prodProfile_acceptsExplicitHttpsOrigin_andDevAllowsLocalhostFallback() {
        MockEnvironment prodEnv = new MockEnvironment()
                .withProperty("spring.datasource.url", "jdbc:postgresql://db.internal:5432/ecommerce_db");
        prodEnv.setActiveProfiles("prod");

        CorsConfigurationSource prodSource =
                corsConfig.corsConfigurationSource(props("https://shop.morrowmarket.com"), prodEnv);
        MockHttpServletRequest apiRequest = new MockHttpServletRequest("GET", "/api/v1/products");
        assertThat(prodSource.getCorsConfiguration(apiRequest))
                .isNotNull()
                .satisfies(cfg -> assertThat(cfg.getAllowedOrigins()).containsExactly("https://shop.morrowmarket.com"));

        MockEnvironment devEnv = new MockEnvironment();
        devEnv.setActiveProfiles("dev");
        CorsConfigurationSource devSource = corsConfig.corsConfigurationSource(props(), devEnv);
        assertThat(devSource.getCorsConfiguration(apiRequest))
                .isNotNull()
                .satisfies(cfg -> assertThat(cfg.getAllowedOrigins()).containsExactly("http://localhost:5173"));
    }

    private static AppProperties props(String... origins) {
        return new AppProperties(
                "INR",
                new AppProperties.Shipping(new BigDecimal("999.00"), new BigDecimal("49.00")),
                new AppProperties.Jwt("VGhpc0lzQVRlc3RPbmx5U2VjcmV0S2V5VGhhdElzQXRMZWFzdDMyQnl0ZXNMb25nMTIzNDU2", 3600000),
                new AppProperties.Cors(List.of(origins)),
                new AppProperties.Admin("admin@example.com", "AdminPass1", "Admin")
        );
    }
}
