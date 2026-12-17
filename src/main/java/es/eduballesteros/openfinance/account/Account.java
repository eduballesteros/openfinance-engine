package es.eduballesteros.openfinance.account;

import jakarta.persistence.*;

import java.util.UUID;

/**
 * Cuenta financiera del usuario (por ejemplo, una cuenta corriente o de ahorro).
 *
 * <p>Se persiste en la tabla {@code accounts}. Por ahora solo se admiten
 * cuentas en euros.</p>
 */
@Entity
@Table(name = "accounts")
public class Account {

    /** Identificador único de la cuenta, generado por JPA al persistirla. */
    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    /** Nombre descriptivo de la cuenta. Obligatorio, máximo 100 caracteres. */
    @Column(nullable = false, length = 100)
    private String name;

    /** Código de divisa ISO 4217 (3 letras). De momento siempre {@code "EUR"}. */
    @Column(nullable = false, length = 3)
    private String currency;

    /** Constructor sin argumentos requerido por JPA. No usar directamente. */
    protected Account() {
    }

    /**
     * Crea una cuenta validando sus datos de entrada.
     *
     * @param name     nombre de la cuenta; no puede ser nulo ni estar en blanco
     * @param currency código de divisa; debe ser {@code "EUR"}
     * @throws IllegalArgumentException si el nombre está vacío o la divisa no es EUR
     */
    public Account(String name, String currency){
        // El nombre es obligatorio
        if(name == null || name.isBlank() || name.length()>=101){
            throw new IllegalArgumentException(
                    "El nombre de la cuenta es obligatorio."
            );
        }

        // Restricción actual del dominio: solo cuentas en euros
        if (!"EUR".equals(currency)){
            throw new IllegalArgumentException(
                    "Solo se admiten cuentas en €."
            );
        }

        this.name = name;
        this.currency = currency;

    }

    /** @return identificador único de la cuenta ({@code null} hasta que se persiste) */
    public UUID getId(){
        return id;
    }

    /** @return nombre de la cuenta */
    public String getName(){
        return name;
    }

    /** @return código de divisa de la cuenta */
    public String getCurrency(){
        return currency;
    }
}
