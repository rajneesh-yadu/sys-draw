package cloud;

public interface CloudKit {
    BlobStore createBlobStore();

    MessageQueue createQueue();
}
