package sorting;

/** Natural order is by id (Comparable); other orders are Comparators chosen by the caller. */
public class Employee implements Comparable<Employee> {
    private final int id;
    private final String name;
    private final int salary;

    Employee(int id, String name, int salary) {
        this.id = id;
        this.name = name;
        this.salary = salary;
    }

    public String name() {
        return name;
    }

    public int salary() {
        return salary;
    }

    @Override
    public int compareTo(Employee other) {
        return Integer.compare(id, other.id);
    }
}
