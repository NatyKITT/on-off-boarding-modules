import { getEmployees } from "@/lib/eos-employees"
import { getSuperiorByPersonalNumber } from "@/lib/eos-superior"
import { snapshotFromSuperior } from "@/lib/person-snapshot"
import { resolveSupervisorFromPositionNum } from "@/lib/systemizace-superior"

type PositionSnapshotFields = {
  supervisorPosition: string | null
  supervisorDepartment: string | null
  supervisorUnitName: string | null
}

type MentorSnapshotFields = {
  mentorPosition: string | null
  mentorDepartment: string | null
  mentorUnitName: string | null
}

export async function resolveSupervisorPositionByPositionNum(
  positionNum: string | null | undefined
): Promise<PositionSnapshotFields | null> {
  const normalized = positionNum?.trim()
  if (!normalized) return null

  const resolved = await resolveSupervisorFromPositionNum(normalized)
  const snapshot = resolved?.snapshot

  if (!snapshot || (!snapshot.position && !snapshot.department)) return null

  return {
    supervisorPosition: snapshot.position || null,
    supervisorDepartment: snapshot.department || null,
    supervisorUnitName: snapshot.unitName || null,
  }
}

export async function resolveSupervisorPositionByPersonalNumber(
  personalNumber: string | null | undefined
): Promise<PositionSnapshotFields | null> {
  const normalized = personalNumber?.trim()
  if (!normalized) return null

  try {
    const superior = await getSuperiorByPersonalNumber(normalized)
    if (!superior) return null

    const snapshot = snapshotFromSuperior(superior, "EOS")
    if (!snapshot.position && !snapshot.department) return null

    return {
      supervisorPosition: snapshot.position || null,
      supervisorDepartment: snapshot.department || null,
      supervisorUnitName: snapshot.unitName || null,
    }
  } catch {
    return null
  }
}

function foldText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim()
}

export async function resolveMentorPosition(
  mentorName: string | null | undefined,
  mentorEmail: string | null | undefined
): Promise<MentorSnapshotFields | null> {
  const foldedName = mentorName ? foldText(mentorName) : ""
  if (!foldedName) return null

  try {
    const directory = await getEmployees("")
    const candidates = directory
      .map((employee) => ({
        employee,
        coreName: foldText(`${employee.name ?? ""} ${employee.surname ?? ""}`),
        coreNameTokens: foldText(
          `${employee.name ?? ""} ${employee.surname ?? ""}`
        )
          .split(" ")
          .filter(Boolean),
      }))
      .filter((entry) => entry.coreName)

    let nameMatches = candidates.filter((entry) =>
      foldedName.includes(entry.coreName)
    )

    if (nameMatches.length === 0) {
      nameMatches = candidates.filter(
        (entry) =>
          entry.coreNameTokens.length > 0 &&
          entry.coreNameTokens.every((token) => foldedName.includes(token))
      )
    }

    let match = nameMatches.length === 1 ? nameMatches[0].employee : null

    if (!match && nameMatches.length > 1 && mentorEmail) {
      const normalizedEmail = mentorEmail.trim().toLowerCase()
      match =
        nameMatches.find(
          (entry) =>
            entry.employee.email?.trim().toLowerCase() === normalizedEmail
        )?.employee ?? null
    }

    if (!match) return null
    if (!match.positionName && !match.department) return null

    return {
      mentorPosition: match.positionName || null,
      mentorDepartment: match.department || null,
      mentorUnitName: match.unitName || null,
    }
  } catch {
    return null
  }
}
