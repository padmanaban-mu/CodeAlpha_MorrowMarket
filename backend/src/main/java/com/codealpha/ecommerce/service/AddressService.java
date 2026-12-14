package com.codealpha.ecommerce.service;

import com.codealpha.ecommerce.dto.request.AddressRequest;
import com.codealpha.ecommerce.dto.response.AddressResponse;
import com.codealpha.ecommerce.entity.Address;
import com.codealpha.ecommerce.entity.User;
import com.codealpha.ecommerce.exception.ResourceNotFoundException;
import com.codealpha.ecommerce.exception.UnauthorizedAccessException;
import com.codealpha.ecommerce.repository.AddressRepository;
import com.codealpha.ecommerce.repository.UserRepository;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

/**
 * Manages customer shipping addresses while maintaining a single default address per user.
 */
@Service
public class AddressService {

    private final AddressRepository addressRepository;
    private final UserRepository userRepository;

    public AddressService(AddressRepository addressRepository, UserRepository userRepository) {
        this.addressRepository = addressRepository;
        this.userRepository = userRepository;
    }

    @Transactional(readOnly = true)
    public List<AddressResponse> listAddresses(Long userId) {
        return addressRepository.findAllByUserIdOrderByIsDefaultDescCreatedAtDesc(userId)
                .stream()
                .map(AddressResponse::from)
                .toList();
    }

    @Transactional
    public AddressResponse createAddress(Long userId, AddressRequest request) {
        return AddressResponse.from(createAddressEntity(userId, request));
    }

    @Transactional
    public Address createAddressEntity(Long userId, AddressRequest request) {
        User customer = userRepository.findByIdForUpdate(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));

        if (request.isDefault()) {
            addressRepository.clearDefaultForUser(userId);
        }

        Address address = new Address();
        address.setUser(customer);
        applyFields(address, request);

        return addressRepository.save(address);
    }

    @Transactional
    public AddressResponse updateAddress(Long userId, Long addressId, AddressRequest request) {
        getOwnedAddress(userId, addressId);
        userRepository.findByIdForUpdate(userId);

        if (request.isDefault()) {
            addressRepository.clearDefaultForUser(userId);
        }

        // Reload as managed entity after bulk update clears the persistence context.
        Address managed = getOwnedAddress(userId, addressId);
        applyFields(managed, request);

        return AddressResponse.from(addressRepository.save(managed));
    }

    @Transactional
    public void deleteAddress(Long userId, Long addressId) {
        Address address = getOwnedAddress(userId, addressId);
        addressRepository.delete(address);
    }

    @Transactional(readOnly = true)
    public Address getOwnedAddress(Long userId, Long addressId) {
        Address address = addressRepository.findWithUserById(addressId)
                .orElseThrow(() -> new ResourceNotFoundException("Address not found with id: " + addressId));
        if (!address.getUser().getId().equals(userId)) {
            throw new UnauthorizedAccessException("You do not have permission to access this address");
        }
        return address;
    }

    private void applyFields(Address address, AddressRequest request) {
        address.setRecipientName(request.recipientName().trim());
        address.setPhone(request.phone().trim());
        address.setStreetLine1(request.streetLine1().trim());
        address.setStreetLine2(StringUtils.hasText(request.streetLine2()) ? request.streetLine2().trim() : null);
        address.setCity(request.city().trim());
        address.setState(request.state().trim());
        address.setPostalCode(request.postalCode().trim());
        address.setCountry(request.country().trim());
        address.setDefault(request.isDefault());
    }
}
