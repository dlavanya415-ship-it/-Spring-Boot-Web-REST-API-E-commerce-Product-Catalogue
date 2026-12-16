package com.catalogue.validation;

import jakarta.validation.Constraint;
import jakarta.validation.Payload;

import java.lang.annotation.Documented;
import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;

/**
 * Rejects CR/LF characters, ASCII/ISO control characters, and HTML angle brackets (&lt;, &gt;).
 */
@Documented
@Constraint(validatedBy = SafeTextValidator.class)
@Target({ElementType.FIELD, ElementType.PARAMETER})
@Retention(RetentionPolicy.RUNTIME)
public @interface SafeText {
    String message() default "must not contain CR/LF, control characters, or HTML angle brackets (< or >)";

    Class<?>[] groups() default {};

    Class<? extends Payload>[] payload() default {};
}
