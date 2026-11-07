package cloud;

import java.util.function.Supplier;

/** A kit as a value: two constructor references instead of a class per family. */
public record CloudKit(Supplier<BlobStore> stores, Supplier<MessageQueue> queues) {
    public static final CloudKit LOCAL = new CloudKit(DiskStore::new, InMemoryQueue::new);
    public static final CloudKit AWS = new CloudKit(S3Store::new, SqsQueue::new);

    public BlobStore createBlobStore() {
        return stores.get();
    }

    public MessageQueue createQueue() {
        return queues.get();
    }
}
