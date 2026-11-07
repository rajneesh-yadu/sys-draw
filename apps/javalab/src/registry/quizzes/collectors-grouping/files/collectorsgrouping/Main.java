package collectorsgrouping;

import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import java.util.stream.Collectors;

record Sale(String region, int amount) {}

public class Main {
    public static void main(String[] args) {
        List<Sale> sales = List.of(new Sale("eu", 10), new Sale("us", 5), new Sale("eu", 7));
        Map<String, Integer> byRegion = sales.stream().collect(Collectors.groupingBy(
                Sale::region, TreeMap::new, Collectors.summingInt(Sale::amount)));
        System.out.println(byRegion);
    }
}
