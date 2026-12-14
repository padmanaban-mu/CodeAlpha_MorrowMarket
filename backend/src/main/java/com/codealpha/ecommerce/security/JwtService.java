package com.codealpha.ecommerce.security;

import com.codealpha.ecommerce.config.AppProperties;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.io.Decoders;
import io.jsonwebtoken.security.Keys;
import java.time.Instant;
import java.util.Date;
import javax.crypto.SecretKey;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;

/**
 * Generates and verifies HS256 JWT access tokens.
 */
@Service
public class JwtService {

    private static final String CLAIM_USER_ID = "userId";
    private static final String CLAIM_ROLE = "role";

    private final SecretKey signingKey;
    private final long expirationMs;

    public JwtService(AppProperties appProperties) {
        AppProperties.Jwt jwtProps = appProperties.jwt();
        if (jwtProps == null || !StringUtils.hasText(jwtProps.secret())) {
            throw new IllegalStateException("APP_JWT_SECRET must be configured");
        }
        byte[] keyBytes;
        try {
            keyBytes = Decoders.BASE64.decode(jwtProps.secret().trim());
        } catch (RuntimeException ex) {
            throw new IllegalStateException("APP_JWT_SECRET must be a valid Base64-encoded 256-bit key", ex);
        }
        if (keyBytes.length < 32) {
            throw new IllegalStateException("APP_JWT_SECRET must decode to at least 32 bytes (256 bits)");
        }
        if (jwtProps.expirationMs() <= 0) {
            throw new IllegalStateException("APP_JWT_EXPIRATION_MS must be positive");
        }
        this.signingKey = Keys.hmacShaKeyFor(keyBytes);
        this.expirationMs = jwtProps.expirationMs();
    }

    public String generateToken(CustomUserDetails userDetails) {
        Instant now = Instant.now();
        Instant expiry = now.plusMillis(expirationMs);

        return Jwts.builder()
                .subject(userDetails.getEmail())
                .claim(CLAIM_USER_ID, userDetails.getId())
                .claim(CLAIM_ROLE, userDetails.getRole().name())
                .issuedAt(Date.from(now))
                .expiration(Date.from(expiry))
                .signWith(signingKey)
                .compact();
    }

    public long getExpirationMs() {
        return expirationMs;
    }

    public String extractEmail(String token) {
        return parseAllClaims(token).getSubject();
    }

    public boolean isTokenValid(String token, CustomUserDetails userDetails) {
        try {
            Claims claims = parseAllClaims(token);
            String subject = claims.getSubject();
            Date expiration = claims.getExpiration();
            return subject != null
                    && subject.equalsIgnoreCase(userDetails.getEmail())
                    && expiration != null
                    && expiration.after(new Date())
                    && userDetails.isEnabled();
        } catch (JwtException | IllegalArgumentException ex) {
            return false;
        }
    }

    private Claims parseAllClaims(String token) {
        return Jwts.parser()
                .verifyWith(signingKey)
                .build()
                .parseSignedClaims(token)
                .getPayload();
    }
}
