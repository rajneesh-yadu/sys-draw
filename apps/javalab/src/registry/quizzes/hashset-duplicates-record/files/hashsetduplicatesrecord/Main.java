package hashsetduplicatesrecord;

import java.util.HashSet;
import java.util.Set;

record Sku(String code, int size) {}

public class Main {
    public static void main(String[] args) {
        Set<Sku> skus = new HashSet<>();
        System.out.println(skus.add(new Sku("TEE", 40)));
        System.out.println(skus.add(new Sku("TEE", 40)));
        System.out.println(skus.add(new Sku("TEE", 42)));
        System.out.println(skus.size());
    }
}
