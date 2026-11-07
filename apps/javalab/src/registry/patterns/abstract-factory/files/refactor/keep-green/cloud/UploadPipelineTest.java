package cloud;

import static org.junit.jupiter.api.Assertions.assertEquals;

import org.junit.jupiter.api.Test;

class UploadPipelineTest {
    @Test
    void localUsesDiskAndMemory() {
        assertEquals("/tmp/uploads/a.pdf | memory <- uploaded a.pdf", new UploadPipeline("local").upload("a.pdf"));
    }

    @Test
    void awsUsesS3AndSqs() {
        assertEquals("s3://uploads/a.pdf | sqs <- uploaded a.pdf", new UploadPipeline("aws").upload("a.pdf"));
    }
}
