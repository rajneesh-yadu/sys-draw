package cloud;

public class Main {
    public static void main(String[] args) {
        System.out.println(new UploadPipeline(new LocalKit()).upload("invoice.pdf"));
        System.out.println(new UploadPipeline(new AwsKit()).upload("invoice.pdf"));
    }
}
