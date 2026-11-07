package cloud;

public class DiskStore implements BlobStore {
    @Override
    public String put(String key) {
        return "/tmp/uploads/" + key;
    }
}
