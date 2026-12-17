package es.eduballesteros.openfinance.category;

import jakarta.persistence.*;

import java.util.UUID;

/**
 * Categoría para clasificar los movimientos financieros
 * (por ejemplo, "Alimentación", "Transporte" u "Ocio").
 *
 * <p>Se persiste en la tabla {@code categories}.</p>
 */
@Entity
@Table(name = "categories")
public class Category {

    /** Identificador único de la categoría, generado por JPA al persistirla. */
    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    /** Nombre de la categoría. Obligatorio, máximo 100 caracteres. */
    @Column (nullable = false, length = 100)
    private String name;

    /** Constructor sin argumentos requerido por JPA. No usar directamente. */
    protected Category() {

    }

    /**
     * Crea una categoría validando su nombre.
     *
     * @param name nombre de la categoría; no puede ser nulo ni estar en blanco
     * @throws IllegalArgumentException si el nombre es nulo o está en blanco
     */
    public Category(String name){
        // El nombre es obligatorio
        if (name == null || name.isBlank() || name.length()>=101){
            throw new IllegalArgumentException(
                    "El nombre de la categoria es obligatorio."
            );
        }
        this.name = name;
    }

    /** @return identificador único de la categoría ({@code null} hasta que se persiste) */
    public UUID getId(){
        return id;
    }

    /** @return nombre de la categoría */
    public String getName(){
        return name;
    }
}
