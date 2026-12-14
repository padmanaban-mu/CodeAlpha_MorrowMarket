package com.codealpha.ecommerce.config;

import java.net.URI;
import java.util.List;
import java.util.Locale;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.env.Environment;
import org.springframework.core.env.Profiles;
import org.springframework.util.StringUtils;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

/**
 * Configures Cross-Origin Resource Sharing for the React frontend origin(s),
 * enforcing explicit non-localhost origins when the production profile is active.
 */
@Configuration
public class CorsConfig {

    @Bean
    public CorsConfigurationSource corsConfigurationSource(
            AppProperties appProperties,
            Environment environment) {
        List<String> configured = (appProperties.cors() != null && appProperties.cors().allowedOrigins() != null)
                ? appProperties.cors().allowedOrigins().stream()
                        .filter(StringUtils::hasText)
                        .map(String::trim)
                        .toList()
                : List.of();

        boolean isProd = environment.acceptsProfiles(Profiles.of("prod"));
        List<String> origins;
        if (isProd) {
            if (!StringUtils.hasText(environment.getProperty("spring.datasource.url"))) {
                throw new IllegalStateException("DB_URL must be explicitly configured in production profile");
            }
            if (configured.isEmpty()) {
                throw new IllegalStateException(
                        "APP_CORS_ALLOWED_ORIGINS must be explicitly configured in production profile");
            }
            for (String origin : configured) {
                if ("*".equals(origin) || isLocalOrigin(origin)) {
                    throw new IllegalStateException(
                            "Wildcard or localhost CORS origins are prohibited in production profile: " + origin);
                }
            }
            origins = configured;
        } else {
            origins = configured.isEmpty() ? List.of("http://localhost:5173") : configured;
        }

        CorsConfiguration configuration = new CorsConfiguration();
        configuration.setAllowedOrigins(origins);
        configuration.setAllowedMethods(List.of("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"));
        configuration.setAllowedHeaders(List.of("Authorization", "Content-Type", "Accept"));
        configuration.setExposedHeaders(List.of("Authorization"));
        configuration.setAllowCredentials(false);
        configuration.setMaxAge(3600L);

        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/api/**", configuration);
        return source;
    }

    private static boolean isLocalOrigin(String origin) {
        try {
            URI uri = URI.create(origin);
            String host = uri.getHost();
            if (host != null) {
                String normalized = host.toLowerCase(Locale.ROOT);
                return "localhost".equals(normalized)
                        || "127.0.0.1".equals(normalized)
                        || "::1".equals(normalized)
                        || "[::1]".equals(normalized);
            }
        } catch (IllegalArgumentException ignored) {
            // Fall back to substring check below
        }
        String lower = origin.toLowerCase(Locale.ROOT);
        return lower.contains("localhost") || lower.contains("127.0.0.1") || lower.contains("[::1]");
    }
}
