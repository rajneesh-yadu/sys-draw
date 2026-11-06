package io;

import java.nio.file.Files;
import java.nio.file.Path;

public class Importer {
    public void load(Path file) {
        try {
            Files.readAllLines(file);
        } catch (Exception e) {
        }
    }

    public int count(String text) {
        try {
            return Integer.parseInt(text);
        } catch (Throwable t) {
            System.out.println("bad number " + t);
            return 0;
        }
    }
}
