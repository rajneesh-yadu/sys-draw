package cloud;

public class AwsKit implements CloudKit {
    @Override
    public BlobStore createBlobStore() {
        return new S3Store();
    }

    @Override
    public MessageQueue createQueue() {
        return new SqsQueue();
    }
}
