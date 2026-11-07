package doubleprecision;

import java.math.BigDecimal;

public class Main {
    public static void main(String[] args) {
        System.out.println(0.1 + 0.2 == 0.3);
        System.out.println(new BigDecimal("0.1").add(new BigDecimal("0.2"))
                .compareTo(new BigDecimal("0.3")) == 0);
    }
}
