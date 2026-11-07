package cloud;

/** Each environment constant is a concrete factory; config picks one by name. */
public enum Environment implements CloudKit {
    LOCAL {
        @Override
        public BlobStore createBlobStore() {
            return new DiskStore();
        }

        @Override
        public MessageQueue createQueue() {
            return new InMemoryQueue();
        }
    },
    AWS {
        @Override
        public BlobStore createBlobStore() {
            return new S3Store();
        }

        @Override
        public MessageQueue createQueue() {
            return new SqsQueue();
        }
    };

    public static CloudKit fromConfig(String env) {
        return valueOf(env.toUpperCase());
    }
}
