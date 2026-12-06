#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Character.h"
#include "AethelgardSpellSystem.h"
#include "AethelgardCharacter.generated.h"

class UCameraComponent;
class USkeletalMeshComponent;

UENUM(BlueprintType)
enum class EAethelgardLineage : uint8
{
	DunedainRanger    UMETA(DisplayName = "Dunedain Ranger"),
	HighElfBattlemage UMETA(DisplayName = "High Elf Battlemage"),
	DwarvenRunesmith  UMETA(DisplayName = "Dwarven Runesmith"),
	DrowShadowblade   UMETA(DisplayName = "Drow Shadowblade")
};

USTRUCT(BlueprintType)
struct FDnDAbilityScores
{
	GENERATED_BODY()

	UPROPERTY(EditAnywhere, BlueprintReadWrite) int32 Strength = 15;
	UPROPERTY(EditAnywhere, BlueprintReadWrite) int32 Dexterity = 16;
	UPROPERTY(EditAnywhere, BlueprintReadWrite) int32 Intelligence = 13;
	UPROPERTY(EditAnywhere, BlueprintReadWrite) int32 Wisdom = 14;
	UPROPERTY(EditAnywhere, BlueprintReadWrite) int32 Constitution = 15;
	UPROPERTY(EditAnywhere, BlueprintReadWrite) int32 Charisma = 13;

	int32 GetModifier(int32 Score) const { return FMath::FloorToInt((Score - 10) / 2.0f); }
};

/**
 * First-Person Skyrim-style Dual-Hand Fantasy Action-RPG Character for Unreal Engine 5.8.
 * Supports: 3-hit melee combo, charged heavy cleave, timed Perfect Parry window,
 * left-hand D&D elemental spellcasting, and Dragon Shout ("FUS · VALAR") cone impulse.
 */
UCLASS()
class AETHELGARD_API AAethelgardCharacter : public ACharacter
{
	GENERATED_BODY()

public:
	AAethelgardCharacter();

	virtual void Tick(float DeltaTime) override;
	virtual void SetupPlayerInputComponent(UInputComponent* PlayerInputComponent) override;

	UFUNCTION(BlueprintCallable, Category = "Aethelgard|Combat")
	void PerformSwordAttack(bool bHeavyPowerAttack);

	UFUNCTION(BlueprintCallable, Category = "Aethelgard|Magic")
	void CastEquippedSpell();

	UFUNCTION(BlueprintCallable, Category = "Aethelgard|Combat")
	void TriggerDragonShout();

	UFUNCTION(BlueprintCallable, Category = "Aethelgard|Combat")
	void SetBlocking(bool bNewBlocking);

	UFUNCTION(BlueprintCallable, Category = "Aethelgard|Combat")
	bool TryPerfectParry(AActor* Attacker);

protected:
	virtual void BeginPlay() override;

	UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "Camera")
	TObjectPtr<UCameraComponent> FirstPersonCamera;

	UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "Viewmodel")
	TObjectPtr<USkeletalMeshComponent> FirstPersonArms;

public:
	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Aethelgard|RPG")
	EAethelgardLineage Lineage = EAethelgardLineage::DunedainRanger;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Aethelgard|RPG")
	FDnDAbilityScores AbilityScores;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Aethelgard|Vitals")
	float Health = 130.f;
	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Aethelgard|Vitals")
	float MaxHealth = 130.f;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Aethelgard|Vitals")
	float Magicka = 105.f;
	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Aethelgard|Vitals")
	float MaxMagicka = 105.f;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Aethelgard|Vitals")
	float Stamina = 115.f;
	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Aethelgard|Vitals")
	float MaxStamina = 115.f;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Aethelgard|Combat")
	float ParryWindowSeconds = 0.40f;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Aethelgard|Combat")
	float ShoutCooldownDuration = 11.0f;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Aethelgard|Magic")
	TArray<FAethelgardSpellDef> GrimoireSpells;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Aethelgard|Magic")
	int32 EquippedSpellIndex = 0;

private:
	bool bIsBlocking = false;
	float BlockElapsed = 0.f;
	float ShoutCooldownRemaining = 0.f;
	int32 MeleeComboIndex = 0;
};
