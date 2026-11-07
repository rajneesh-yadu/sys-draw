package cloud;

/** The abstract factory: one family of infrastructure that must match (no S3 with a local queue). */
public interface CloudKit {
    BlobStore createBlobStore();

    MessageQueue createQueue();
}
