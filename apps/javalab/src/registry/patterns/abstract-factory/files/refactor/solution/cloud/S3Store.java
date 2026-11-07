package cloud;

public class S3Store implements BlobStore {
    @Override
    public String put(String key) {
        return "s3://uploads/" + key;
    }
}
