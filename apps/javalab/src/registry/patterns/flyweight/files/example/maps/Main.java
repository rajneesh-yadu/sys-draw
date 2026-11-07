package maps;

public class Main {
    public static void main(String[] args) {
        DeliveryMap map = new DeliveryMap();
        map.add("restaurant", 2, 3);
        map.add("restaurant", 8, 1);
        map.add("rider", 4, 4);
        map.add("rider", 5, 2);
        map.add("customer", 9, 9);
        map.add("restaurant", 1, 7);
        System.out.println(map.render());
        System.out.println(map.stats());
    }
}
