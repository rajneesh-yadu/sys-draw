package cloud;

public class LocalKit implements CloudKit {
    @Override
    public BlobStore createBlobStore() {
        return new DiskStore();
    }

    @Override
    public MessageQueue createQueue() {
        return new InMemoryQueue();
    }
}
