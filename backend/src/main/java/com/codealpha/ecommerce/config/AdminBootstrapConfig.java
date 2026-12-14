package com.codealpha.ecommerce.config;

import com.codealpha.ecommerce.entity.Role;
import com.codealpha.ecommerce.entity.User;
import com.codealpha.ecommerce.repository.UserRepository;
import java.util.Locale;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.util.StringUtils;

/**
 * Bootstraps an initial ADMIN user exclusively from environment-supplied properties.
 */
@Configuration
public class AdminBootstrapConfig {

    private static final Logger log = LoggerFactory.getLogger(AdminBootstrapConfig.class);

    @Bean
    public CommandLineRunner bootstrapAdminUser(
            AppProperties appProperties,
            UserRepository userRepository,
            PasswordEncoder passwordEncoder,
            TransactionTemplate transactionTemplate) {
        return args -> transactionTemplate.executeWithoutResult(status -> {
            AppProperties.Admin adminProps = appProperties.admin();
            if (adminProps == null
                    || !StringUtils.hasText(adminProps.email())
                    || !StringUtils.hasText(adminProps.password())) {
                log.info("Admin bootstrap skipped: APP_ADMIN_EMAIL / APP_ADMIN_PASSWORD not configured");
                return;
            }

            String normalizedEmail = adminProps.email().trim().toLowerCase(Locale.ROOT);
            if (userRepository.existsByEmailIgnoreCase(normalizedEmail)) {
                log.debug("Admin bootstrap skipped: account already exists");
                return;
            }

            String fullName = StringUtils.hasText(adminProps.fullName())
                    ? adminProps.fullName().trim()
                    : "Store Administrator";

            User admin = new User();
            admin.setFullName(fullName);
            admin.setEmail(normalizedEmail);
            admin.setPasswordHash(passwordEncoder.encode(adminProps.password()));
            admin.setRole(Role.ADMIN);
            admin.setActive(true);

            userRepository.save(admin);
            log.info("Bootstrapped initial ADMIN account from environment configuration");
        });
    }
}
