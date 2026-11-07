package cloud;

public class UploadPipeline {
    private final BlobStore store;
    private final MessageQueue queue;

    public UploadPipeline(CloudKit kit) {
        store = kit.createBlobStore();
        queue = kit.createQueue();
    }

    public UploadPipeline(String env) {
        this(env.equals("aws") ? new AwsKit() : new LocalKit());
    }

    public String upload(String file) {
        String location = store.put(file);
        return location + " | " + queue.publish("uploaded " + file);
    }
}
