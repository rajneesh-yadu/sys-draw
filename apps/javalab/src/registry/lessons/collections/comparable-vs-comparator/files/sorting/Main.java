package sorting;

import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.List;

public class Main {
    public static void main(String[] args) {
        List<Employee> team = new ArrayList<>();
        team.add(new Employee(3, "Asha", 120));
        team.add(new Employee(1, "Ravi", 90));
        team.add(new Employee(2, "Meera", 90));

        Collections.sort(team);
        System.out.println(names(team));

        Comparator<Employee> bySalary = Comparator.comparingInt(Employee::salary);
        team.sort(bySalary.reversed().thenComparing(Employee::name));
        System.out.println(names(team));
    }

    static String names(List<Employee> team) {
        StringBuilder sb = new StringBuilder();
        for (Employee e : team) {
            sb.append(e.name()).append(' ');
        }
        return sb.toString().trim();
    }
}
