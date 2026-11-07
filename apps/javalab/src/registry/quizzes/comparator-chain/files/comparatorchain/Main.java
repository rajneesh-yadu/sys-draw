package comparatorchain;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;

record Player(String name, int score) {}

public class Main {
    public static void main(String[] args) {
        List<Player> ps = new ArrayList<>(List.of(
                new Player("cy", 7), new Player("ana", 9), new Player("bo", 7)));
        ps.sort(Comparator.comparingInt(Player::score).reversed()
                .thenComparing(Player::name));
        System.out.println(String.join(" ", ps.stream().map(Player::name).toList()));
    }
}
