package com.catalogue.exception;

import com.catalogue.dto.ApiErrorResponse;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.ConstraintViolationException;
import org.springframework.context.MessageSourceResolvable;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.HandlerMethodValidationException;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;

import java.time.Instant;
import java.util.List;

@RestControllerAdvice
public class GlobalExceptionHandler {

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<ApiErrorResponse> handleMethodArgumentNotValid(
            MethodArgumentNotValidException ex,
            HttpServletRequest request
    ) {
        List<ApiErrorResponse.FieldViolation> violations = ex.getBindingResult()
                .getFieldErrors()
                .stream()
                .map(err -> new ApiErrorResponse.FieldViolation(
                        err.getField(),
                        err.getDefaultMessage() != null ? err.getDefaultMessage() : "invalid value"
                ))
                .toList();

        return buildResponse(
                HttpStatus.BAD_REQUEST,
                "Request body validation failed",
                request.getRequestURI(),
                violations
        );
    }

    @ExceptionHandler(HandlerMethodValidationException.class)
    public ResponseEntity<ApiErrorResponse> handleHandlerMethodValidation(
            HandlerMethodValidationException ex,
            HttpServletRequest request
    ) {
        List<ApiErrorResponse.FieldViolation> violations = ex.getAllErrors()
                .stream()
                .map(err -> new ApiErrorResponse.FieldViolation(
                        resolveParameterName(err),
                        err.getDefaultMessage() != null ? err.getDefaultMessage() : "invalid parameter"
                ))
                .toList();

        return buildResponse(
                HttpStatus.BAD_REQUEST,
                "Query or path parameter validation failed",
                request.getRequestURI(),
                violations
        );
    }

    @ExceptionHandler(ConstraintViolationException.class)
    public ResponseEntity<ApiErrorResponse> handleConstraintViolation(
            ConstraintViolationException ex,
            HttpServletRequest request
    ) {
        List<ApiErrorResponse.FieldViolation> violations = ex.getConstraintViolations()
                .stream()
                .map(v -> new ApiErrorResponse.FieldViolation(
                        v.getPropertyPath().toString(),
                        v.getMessage()
                ))
                .toList();

        return buildResponse(
                HttpStatus.BAD_REQUEST,
                "Parameter constraint validation failed",
                request.getRequestURI(),
                violations
        );
    }

    @ExceptionHandler(InvalidQueryParameterException.class)
    public ResponseEntity<ApiErrorResponse> handleInvalidQueryParameter(
            InvalidQueryParameterException ex,
            HttpServletRequest request
    ) {
        return buildResponse(
                HttpStatus.BAD_REQUEST,
                ex.getMessage(),
                request.getRequestURI(),
                List.of(new ApiErrorResponse.FieldViolation(ex.getParameter(), ex.getMessage()))
        );
    }

    @ExceptionHandler(MethodArgumentTypeMismatchException.class)
    public ResponseEntity<ApiErrorResponse> handleTypeMismatch(
            MethodArgumentTypeMismatchException ex,
            HttpServletRequest request
    ) {
        String paramName = ex.getName();
        return buildResponse(
                HttpStatus.BAD_REQUEST,
                "Invalid value type for parameter '" + paramName + "'",
                request.getRequestURI(),
                List.of(new ApiErrorResponse.FieldViolation(paramName, "invalid parameter type"))
        );
    }

    @ExceptionHandler(HttpMessageNotReadableException.class)
    public ResponseEntity<ApiErrorResponse> handleUnreadableBody(
            HttpMessageNotReadableException ex,
            HttpServletRequest request
    ) {
        return buildResponse(
                HttpStatus.BAD_REQUEST,
                "Malformed JSON payload or unsupported property",
                request.getRequestURI(),
                List.of()
        );
    }

    @ExceptionHandler(ProductNotFoundException.class)
    public ResponseEntity<ApiErrorResponse> handleNotFound(
            ProductNotFoundException ex,
            HttpServletRequest request
    ) {
        return buildResponse(HttpStatus.NOT_FOUND, ex.getMessage(), request.getRequestURI(), List.of());
    }

    @ExceptionHandler(DuplicateSkuException.class)
    public ResponseEntity<ApiErrorResponse> handleDuplicateSku(
            DuplicateSkuException ex,
            HttpServletRequest request
    ) {
        return buildResponse(
                HttpStatus.CONFLICT,
                ex.getMessage(),
                request.getRequestURI(),
                List.of(new ApiErrorResponse.FieldViolation("sku", ex.getMessage()))
        );
    }

    @ExceptionHandler(Exception.class)
    public ResponseEntity<ApiErrorResponse> handleUnexpected(
            Exception ex,
            HttpServletRequest request
    ) {
        return buildResponse(
                HttpStatus.INTERNAL_SERVER_ERROR,
                "An unexpected internal error occurred",
                request.getRequestURI(),
                List.of()
        );
    }

    private String resolveParameterName(MessageSourceResolvable resolvable) {
        String[] codes = resolvable.getCodes();
        if (codes != null && codes.length > 0) {
            String first = codes[0];
            int lastDot = first.lastIndexOf('.');
            if (lastDot >= 0 && lastDot + 1 < first.length()) {
                return first.substring(lastDot + 1);
            }
            return first;
        }
        return "parameter";
    }

    private ResponseEntity<ApiErrorResponse> buildResponse(
            HttpStatus status,
            String message,
            String path,
            List<ApiErrorResponse.FieldViolation> violations
    ) {
        ApiErrorResponse body = new ApiErrorResponse(
                Instant.now(),
                status.value(),
                status.getReasonPhrase(),
                message,
                path,
                violations
        );
        return ResponseEntity.status(status).body(body);
    }
}
