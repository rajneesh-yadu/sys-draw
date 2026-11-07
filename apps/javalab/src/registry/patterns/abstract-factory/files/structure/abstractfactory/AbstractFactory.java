package abstractfactory;

/** Creates a family of products that belong together. */
public interface AbstractFactory {
    ProductA createProductA();

    ProductB createProductB();
}
