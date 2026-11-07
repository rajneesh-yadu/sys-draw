package cloud;

/** The client: knows only interfaces, gets a matching store and queue from the kit. */
public class UploadPipeline {
    private final BlobStore store;
    private final MessageQueue queue;

    public UploadPipeline(CloudKit kit) {
        store = kit.createBlobStore();
        queue = kit.createQueue();
    }

    public String upload(String file) {
        String location = store.put(file);
        return location + " | " + queue.publish("uploaded " + file);
    }
}
