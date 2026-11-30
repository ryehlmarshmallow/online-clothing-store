package com.store.clothing.adapter.storage;

import com.store.clothing.common.NotFoundException;
import com.store.clothing.config.StorageProperties;

import jakarta.annotation.PostConstruct;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Service;
import software.amazon.awssdk.core.sync.RequestBody;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.model.CreateBucketRequest;
import software.amazon.awssdk.services.s3.model.DeleteObjectRequest;
import software.amazon.awssdk.services.s3.model.GetObjectRequest;
import software.amazon.awssdk.services.s3.model.HeadBucketRequest;
import software.amazon.awssdk.services.s3.model.NoSuchBucketException;
import software.amazon.awssdk.services.s3.model.NoSuchKeyException;
import software.amazon.awssdk.services.s3.model.PutObjectRequest;
import software.amazon.awssdk.services.s3.model.S3Exception;

@Service
@Profile("!test")
@RequiredArgsConstructor
@Slf4j
public class S3StorageAdapter implements StorageAdapter {

    private final S3Client s3Client;
    private final StorageProperties properties;

    @PostConstruct
    void ensureBucket() {
        try {
            s3Client.headBucket(HeadBucketRequest.builder().bucket(properties.bucket()).build());
            log.info("S3 bucket '{}' is ready", properties.bucket());
        } catch (NoSuchBucketException ex) {
            createBucket();
        } catch (S3Exception ex) {
            if (ex.statusCode() == 404) {
                createBucket();
            } else {
                log.warn("Could not verify S3 bucket '{}': {}. The application will keep starting; "
                        + "uploads will retry when the object store is reachable.", properties.bucket(), ex.getMessage());
            }
        } catch (RuntimeException ex) {
            log.warn("Object storage is not reachable at startup ({}). Uploads will retry on demand.",
                    ex.getMessage());
        }
    }

    private void createBucket() {
        try {
            s3Client.createBucket(CreateBucketRequest.builder().bucket(properties.bucket()).build());
            log.info("Created S3 bucket '{}'", properties.bucket());
        } catch (S3Exception ex) {
            log.warn("Could not create S3 bucket '{}': {}", properties.bucket(), ex.getMessage());
        }
    }

    @Override
    public void putObject(String key, byte[] bytes, String contentType) {
        s3Client.putObject(PutObjectRequest.builder()
                .bucket(properties.bucket())
                .key(key)
                .contentType(contentType)
                .build(), RequestBody.fromBytes(bytes));
    }

    @Override
    public byte[] getObject(String key) {
        try {
            return s3Client.getObjectAsBytes(GetObjectRequest.builder()
                    .bucket(properties.bucket())
                    .key(key)
                    .build()).asByteArray();
        } catch (NoSuchKeyException | NoSuchBucketException ex) {
            throw new NotFoundException("Media object not found");
        } catch (S3Exception ex) {
            if (ex.statusCode() == 404) {
                throw new NotFoundException("Media object not found");
            }
            throw ex;
        }
    }

    @Override
    public void deleteObject(String key) {
        try {
            s3Client.deleteObject(DeleteObjectRequest.builder()
                    .bucket(properties.bucket())
                    .key(key)
                    .build());
        } catch (S3Exception ex) {
            log.warn("Could not delete S3 object '{}': {}", key, ex.getMessage());
        }
    }

    @Override
    public boolean exists(String key) {
        try {
            s3Client.headObject(builder -> builder.bucket(properties.bucket()).key(key));
            return true;
        } catch (NoSuchKeyException | NoSuchBucketException ex) {
            return false;
        } catch (S3Exception ex) {
            return ex.statusCode() != 404;
        }
    }

    @Override
    public String providerName() {
        return "s3";
    }
}
