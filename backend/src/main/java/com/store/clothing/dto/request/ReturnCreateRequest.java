package com.store.clothing.dto.request;

import com.store.clothing.domain.enums.ReturnCaseType;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.util.List;

public record ReturnCreateRequest(
        @NotNull(message = "Return type is required")
        ReturnCaseType caseType,

        @NotBlank(message = "Reason is required")
        @Size(max = 60)
        String reasonCode,

        @Size(max = 1000)
        String customerNote,

        @Size(max = 8)
        List<@Size(max = 500) String> evidenceUrls
) {
}
