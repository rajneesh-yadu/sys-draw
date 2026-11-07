package catchordererror;

import java.io.FileNotFoundException;
import java.io.FileReader;
import java.io.IOException;

public class Main {
    public static void main(String[] args) {
        try {
            new FileReader("missing.txt").close();
        } catch (IOException e) {
            System.out.println("io");
        } catch (FileNotFoundException e) {
            System.out.println("not found");
        }
    }
}
