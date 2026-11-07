package textblock;

public class Main {
    public static void main(String[] args) {
        String json = """
            {
              "id": 7
            }""";
        System.out.println(json.lines().count() + " " + json.startsWith("{"));
    }
}
