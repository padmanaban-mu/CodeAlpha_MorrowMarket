package com.codealpha.ecommerce.service;

import com.codealpha.ecommerce.dto.request.CategoryRequest;
import com.codealpha.ecommerce.dto.response.CategoryResponse;
import com.codealpha.ecommerce.entity.Category;
import com.codealpha.ecommerce.exception.ConflictException;
import com.codealpha.ecommerce.exception.DuplicateResourceException;
import com.codealpha.ecommerce.exception.InvalidOperationException;
import com.codealpha.ecommerce.exception.ResourceNotFoundException;
import com.codealpha.ecommerce.repository.CategoryRepository;
import com.codealpha.ecommerce.repository.ProductRepository;
import com.codealpha.ecommerce.util.SlugUtils;
import java.util.List;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

/**
 * Manages public category listing and administrative category CRUD operations.
 */
@Service
public class CategoryService {

    private final CategoryRepository categoryRepository;
    private final ProductRepository productRepository;

    public CategoryService(CategoryRepository categoryRepository, ProductRepository productRepository) {
        this.categoryRepository = categoryRepository;
        this.productRepository = productRepository;
    }

    @Transactional(readOnly = true)
    public List<CategoryResponse> getAllCategories() {
        return categoryRepository.findAll(Sort.by(Sort.Direction.ASC, "name"))
                .stream()
                .map(CategoryResponse::from)
                .toList();
    }

    @Transactional
    public CategoryResponse createCategory(CategoryRequest request) {
        String trimmedName = request.name().trim();
        String slug = resolveSlug(request.slug(), trimmedName);

        if (categoryRepository.existsByNameIgnoreCase(trimmedName)) {
            throw new DuplicateResourceException("Category with name '" + trimmedName + "' already exists");
        }
        if (categoryRepository.existsBySlugIgnoreCase(slug)) {
            throw new DuplicateResourceException("Category with slug '" + slug + "' already exists");
        }

        Category category = new Category();
        category.setName(trimmedName);
        category.setSlug(slug);
        category.setDescription(StringUtils.hasText(request.description()) ? request.description().trim() : null);

        return CategoryResponse.from(categoryRepository.save(category));
    }

    @Transactional
    public CategoryResponse updateCategory(Long id, CategoryRequest request) {
        Category category = categoryRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Category not found with id: " + id));

        String trimmedName = request.name().trim();
        String slug = resolveSlug(request.slug(), trimmedName);

        if (categoryRepository.existsByNameIgnoreCaseAndIdNot(trimmedName, id)) {
            throw new DuplicateResourceException("Category with name '" + trimmedName + "' already exists");
        }
        if (categoryRepository.existsBySlugIgnoreCaseAndIdNot(slug, id)) {
            throw new DuplicateResourceException("Category with slug '" + slug + "' already exists");
        }

        category.setName(trimmedName);
        category.setSlug(slug);
        category.setDescription(StringUtils.hasText(request.description()) ? request.description().trim() : null);

        return CategoryResponse.from(categoryRepository.save(category));
    }

    @Transactional
    public void deleteCategory(Long id) {
        Category category = categoryRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Category not found with id: " + id));

        if (productRepository.existsByCategoryId(id)) {
            throw new ConflictException(
                    "Cannot delete category '" + category.getName() + "' because products are assigned to it"
            );
        }

        categoryRepository.delete(category);
    }

    private String resolveSlug(String requestedSlug, String name) {
        String raw = StringUtils.hasText(requestedSlug) ? requestedSlug : name;
        String slug = SlugUtils.toSlug(raw);
        if (!StringUtils.hasText(slug)) {
            throw new InvalidOperationException("Could not derive a valid category slug");
        }
        return slug;
    }
}
