package cloud;

/** Picks its infrastructure with two separate checks that must always agree. */
public class UploadPipeline {
    private final BlobStore store;
    private final MessageQueue queue;

    public UploadPipeline(String env) {
        if (env.equals("aws")) {
            store = new S3Store();
        } else {
            store = new DiskStore();
        }
        if (env.equals("aws")) {
            queue = new SqsQueue();
        } else {
            queue = new InMemoryQueue();
        }
    }

    public String upload(String file) {
        String location = store.put(file);
        return location + " | " + queue.publish("uploaded " + file);
    }
}
