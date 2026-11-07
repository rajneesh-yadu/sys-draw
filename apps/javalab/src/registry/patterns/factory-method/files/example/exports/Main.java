package exports;

import java.util.List;

public class Main {
    public static void main(String[] args) {
        List<String> rows = List.of("asha,3", "ravi,5");
        System.out.println(new CsvReportJob().run("sales", rows));
        System.out.println(new JsonReportJob().run("sales", rows));
    }
}
