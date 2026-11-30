package com.store.clothing.dto.request;

import com.store.clothing.domain.enums.InspectionStatus;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.util.UUID;

public record ReturnInspectRequest(
        @NotNull(message = "Inspection result is required")
        InspectionStatus inspectionStatus,

        @Size(max = 1000)
        String inspectionNote,

        UUID replacementVariantId,

        @Min(value = 0, message = "Refund amount cannot be negative")
        Long refundAmountVnd
) {
}
